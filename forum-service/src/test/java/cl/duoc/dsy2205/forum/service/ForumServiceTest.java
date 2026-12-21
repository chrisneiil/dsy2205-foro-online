package cl.duoc.dsy2205.forum.service;

import cl.duoc.dsy2205.forum.dto.ForumDtos.*;
import cl.duoc.dsy2205.forum.model.*;
import cl.duoc.dsy2205.forum.repository.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ForumServiceTest {
    @Mock CategoryRepository categories;
    @Mock TopicRepository topics;
    @Mock CommentRepository comments;
    @Mock ForumUserRepository users;
    ForumService service;
    Category category;
    ForumUserRef author;
    Topic topic;
    ForumComment comment;

    @BeforeEach
    void setup() {
        service = new ForumService(categories, topics, comments, users);
        category = instantiate(Category.class);
        ReflectionTestUtils.setField(category,"id",2L);
        ReflectionTestUtils.setField(category,"name","Java");
        ReflectionTestUtils.setField(category,"description","Programación");
        author = instantiate(ForumUserRef.class);
        ReflectionTestUtils.setField(author,"id",3L);
        ReflectionTestUtils.setField(author,"username","ana");
        ReflectionTestUtils.setField(author,"displayName","Ana");
        ReflectionTestUtils.setField(author,"role","USER");
        ReflectionTestUtils.setField(author,"active",true);
        topic = new Topic("Consulta", "Contenido", author, category);
        ReflectionTestUtils.setField(topic,"id",4L);
        comment = new ForumComment("Respuesta",topic,author);
        ReflectionTestUtils.setField(comment,"id",5L);
    }

    @Test
    void listsCategoriesAndActiveTopics() {
        when(categories.findAll()).thenReturn(List.of(category));
        when(topics.findByStatusOrderByCreatedAtDesc("ACTIVE")).thenReturn(List.of(topic));
        when(topics.findById(4L)).thenReturn(Optional.of(topic));
        when(comments.countByTopic_IdAndStatus(4L,"ACTIVE")).thenReturn(2L);
        assertThat(service.categories()).containsExactly(new CategoryResponse(2L,"Java","Programación"));
        assertThat(service.allActiveTopics().get(0).replies()).isEqualTo(2);
        assertThat(service.topic(4L).author()).isEqualTo("Ana");
        assertThat(author.getRole()).isEqualTo("USER");
        topic.setStatus("HIDDEN");
        assertThatThrownBy(() -> service.topic(4L)).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> service.topic(99L)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void searchesAndReportsCategoryActivity() {
        var row = mock(TopicRepository.TopicSearchRow.class);
        when(row.getId()).thenReturn(4L);
        when(row.getTitle()).thenReturn("Consulta");
        when(row.getCategory()).thenReturn("Java");
        when(row.getAuthor()).thenReturn("ana");
        when(row.getCreatedAt()).thenReturn(LocalDateTime.now());
        when(row.getCommentCount()).thenReturn(1L);
        when(topics.search("java",2L,3L)).thenReturn(List.of(row));
        assertThat(service.search(" java ",2L,3L).get(0).commentCount()).isEqualTo(1);
        service.search(null,null,null);
        service.search("  ",null,null);
        verify(topics,times(2)).search(null,null,null);
        when(topics.categoryActivity()).thenReturn(List.<Object[]>of(new Object[]{"Java",1L,2L}));
        assertThat(service.categoryActivity()).containsExactly(new CategoryActivity("Java",1,2));
    }

    @Test
    void createsAndUpdatesTopicAsOwnerOrAdministrator() {
        when(users.findByUsername("ana")).thenReturn(Optional.of(author));
        when(categories.findById(2L)).thenReturn(Optional.of(category));
        when(topics.save(any(Topic.class))).thenAnswer(i -> i.getArgument(0));
        when(topics.findById(4L)).thenReturn(Optional.of(topic));
        var request = new TopicRequest("Nuevo","Contenido nuevo",2L);
        assertThat(service.createTopic(request,"ana").title()).isEqualTo("Nuevo");
        assertThat(service.updateTopic(4L,request,"ana",false).body()).isEqualTo("Contenido nuevo");
        assertThat(service.updateTopic(4L,new TopicRequest("Admin","Editado",2L),"admin",true).title()).isEqualTo("Admin");
        assertThatThrownBy(() -> service.updateTopic(4L,request,"otro",false)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void rejectsInactiveUserMissingCategoryAndUnauthorizedDelete() {
        when(users.findByUsername("ana")).thenReturn(Optional.of(author));
        when(users.findByUsername("missing")).thenReturn(Optional.empty());
        var request = new TopicRequest("Nuevo","Contenido",99L);
        assertThatThrownBy(() -> service.createTopic(request,"missing")).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.createTopic(request,"ana")).isInstanceOf(ResponseStatusException.class);
        ReflectionTestUtils.setField(author,"active",false);
        assertThatThrownBy(() -> service.createTopic(request,"ana")).isInstanceOfSatisfying(ResponseStatusException.class,
            e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
        when(topics.findById(4L)).thenReturn(Optional.of(topic));
        assertThatThrownBy(() -> service.deleteTopic(4L,"otro",false)).isInstanceOf(ResponseStatusException.class);
        verify(topics,never()).delete(any());
        service.deleteTopic(4L,"ana",false);
        verify(comments).deleteByTopic_Id(4L);
        verify(topics).delete(topic);
    }

    @Test
    void createsListsUpdatesAndDeletesComments() {
        when(topics.findById(4L)).thenReturn(Optional.of(topic));
        when(users.findByUsername("ana")).thenReturn(Optional.of(author));
        when(comments.save(any(ForumComment.class))).thenAnswer(i -> i.getArgument(0));
        when(comments.findById(5L)).thenReturn(Optional.of(comment));
        when(comments.findByTopicIdAndStatusOrderByCreatedAtAsc(4L,"ACTIVE")).thenReturn(List.of(comment));
        assertThat(service.createComment(4L,new CommentRequest("Nuevo comentario"),"ana").body()).isEqualTo("Nuevo comentario");
        assertThat(service.commentsFor(4L).get(0).id()).isEqualTo(5);
        assertThat(service.updateComment(5L,new CommentRequest("Editado"),"ana",false).body()).isEqualTo("Editado");
        assertThatThrownBy(() -> service.deleteComment(5L,"otro",false)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.updateComment(99L,new CommentRequest("x"),"ana",false)).isInstanceOf(ResponseStatusException.class);
        service.deleteComment(5L,"admin",true);
        verify(comments).delete(comment);
        topic.setStatus("HIDDEN");
        assertThatThrownBy(() -> service.commentsFor(4L)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service.createComment(4L,new CommentRequest("x"),"ana")).isInstanceOf(ResponseStatusException.class);
    }

    private static <T> T instantiate(Class<T> type) {
        try {
            var ctor = type.getDeclaredConstructor();
            ctor.setAccessible(true);
            return ctor.newInstance();
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
